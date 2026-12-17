package ca.wopt.hassounwidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.SystemClock
import android.util.SizeF
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

internal object HassounWidgetStore {
  const val PREFS = "hassoun_widget_preferences"
  const val SCHEDULE_FILE = "hassoun_widget_schedule.json"
  const val ACTION_REFRESH = "ca.wopt.hassounwidget.REFRESH"
}

private data class PrayerMoment(
  val key: String,
  val name: String,
  val timeText: String,
  val targetMillis: Long,
  val dateKey: String,
  val day: JSONObject
)

class HassounPrayerWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    appWidgetIds.forEach { updateWidget(context, appWidgetManager, it) }
  }

  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: android.os.Bundle) {
    updateWidget(context, appWidgetManager, appWidgetId)
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (
      intent.action == HassounWidgetStore.ACTION_REFRESH ||
      intent.action == Intent.ACTION_BOOT_COMPLETED ||
      intent.action == Intent.ACTION_TIME_CHANGED ||
      intent.action == Intent.ACTION_TIMEZONE_CHANGED ||
      intent.action == Intent.ACTION_CONFIGURATION_CHANGED
    ) {
      updateAll(context)
    }
  }

  companion object {
    private val prayerKeys = listOf("fajr", "dhuhr", "asr", "maghrib", "isha")
    private val englishNames = mapOf("fajr" to "Fajr", "dhuhr" to "Dhuhr", "asr" to "Asr", "maghrib" to "Maghrib", "isha" to "Isha")
    private val arabicNames = mapOf("fajr" to "الفجر", "dhuhr" to "الظهر", "asr" to "العصر", "maghrib" to "المغرب", "isha" to "العشاء")
    private val prayerIcons = mapOf(
      "fajr" to R.drawable.ic_widget_fajr,
      "dhuhr" to R.drawable.ic_widget_dhuhr,
      "asr" to R.drawable.ic_widget_asr,
      "maghrib" to R.drawable.ic_widget_maghrib,
      "isha" to R.drawable.ic_widget_isha
    )
    private val toronto = TimeZone.getTimeZone("America/Toronto")

    fun updateAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val providers = listOf(
        HassounPrayerWidgetProvider::class.java,
        HassounSquareWidgetProvider::class.java,
        HassounVerticalWidgetProvider::class.java,
        HassounSlimWidgetProvider::class.java
      )
      providers.forEach { providerClass ->
        val component = ComponentName(context, providerClass)
        manager.getAppWidgetIds(component).forEach { updateWidget(context, manager, it, false) }
      }
      val lock = ComponentName(context, HassounLockScreenWidgetProvider::class.java)
      manager.getAppWidgetIds(lock).forEach { updateWidget(context, manager, it, false) }
    }

    fun updateTransparentWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
      updateWidget(context, manager, appWidgetId, false)
    }

    private fun updateWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int, forceLockScreen: Boolean = false) {
      val widgetOptions = manager.getAppWidgetOptions(appWidgetId)
      val hostCategory = widgetOptions.getInt(
        AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY,
        AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN
      )
      val isLockScreen = forceLockScreen || (hostCategory and AppWidgetProviderInfo.WIDGET_CATEGORY_KEYGUARD) != 0
      val prefs = context.getSharedPreferences(HassounWidgetStore.PREFS, Context.MODE_PRIVATE)
      val requestedLayout = prefs.getString("layout", "full") ?: "full"
      val providerClassName = manager.getAppWidgetInfo(appWidgetId)?.provider?.className.orEmpty()
      val providerLayout = when {
        providerClassName.endsWith("HassounSquareWidgetProvider") -> "square"
        providerClassName.endsWith("HassounVerticalWidgetProvider") -> "vertical"
        providerClassName.endsWith("HassounSlimWidgetProvider") -> "slim"
        providerClassName.endsWith("HassounPrayerWidgetProvider") -> "full"
        else -> null
      }
      val locale = prefs.getString("locale", "en") ?: "en"
      val schedule = loadSchedule(context)
      val next = schedule?.let { findNextPrayer(it, locale) }
      val desired = if (isLockScreen) requestedLayout else providerLayout ?: requestedLayout
      val scale = context.resources.configuration.fontScale
      val width = widgetOptions.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)
      val height = widgetOptions.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)
      val fallback = widgetFit(desired, width, height, scale)
      @Suppress("DEPRECATION")
      val actualSizes = if (!isLockScreen && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        widgetOptions.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
          .orEmpty().filter { it.width > 0 && it.height > 0 }.distinct().take(16)
      } else emptyList()
      val views = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && actualSizes.isNotEmpty()) {
        RemoteViews(actualSizes.associateWith { size ->
          buildViews(context, false, widgetFit(desired, size.width.toInt(), size.height.toInt(), scale), schedule, next)
        })
      } else buildViews(context, isLockScreen, fallback, schedule, next)
      manager.updateAppWidget(appWidgetId, views)
      next?.let { scheduleNextRefresh(context, it.targetMillis + 15_000L) }
    }

    private fun buildViews(
      context: Context,
      isLockScreen: Boolean,
      fit: WidgetFit,
      schedule: JSONObject?,
      next: PrayerMoment?
    ): RemoteViews {
      val layout = fit.layout
      val prefs = context.getSharedPreferences(HassounWidgetStore.PREFS, Context.MODE_PRIVATE)
      val views = RemoteViews(
        context.packageName,
        if (isLockScreen) R.layout.hassoun_prayer_widget_lockscreen
        else when (layout) {
          "vertical" -> R.layout.hassoun_prayer_widget_vertical
          "square" -> R.layout.hassoun_prayer_widget_square
          "slim", "compact", "next" -> if (fit.width < 190) R.layout.hassoun_prayer_widget_micro else R.layout.hassoun_prayer_widget_slim
          else -> R.layout.hassoun_prayer_widget
        }
      )
      val locale = prefs.getString("locale", "en") ?: "en"
      val storedTheme = prefs.getString("theme", "emerald") ?: "emerald"
      val appearance = prefs.getString("appearance", "auto") ?: "auto"
      val systemDark = (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
      val theme = when (appearance) {
        "light" -> "ivory"
        "dark" -> "midnight"
        "auto" -> if (systemDark) "midnight" else "ivory"
        else -> storedTheme
      }
      val showCountdown = prefs.getBoolean("showCountdown", true)
      val showHijri = prefs.getBoolean("showHijri", true)
      val showGregorian = prefs.getBoolean("showGregorian", true)
      val showAllPrayers = prefs.getBoolean("showAllPrayers", true)
      val showLocation = prefs.getBoolean("showLocation", false)
      val showLogo = prefs.getBoolean("showLogo", true)
      val showArabicNames = prefs.getBoolean("showArabicNames", true)
      val highlightNext = prefs.getBoolean("highlightNext", true)
      val timeSize = prefs.getString("timeSize", "large") ?: "large"
      var countdownStyle = prefs.getString("countdownStyle", "circle") ?: "circle"
      if (!prefs.getBoolean("countdownStyleV061Migrated", false)) {
        countdownStyle = "circle"
        prefs.edit()
          .putString("countdownStyle", "circle")
          .putBoolean("countdownStyleV060Migrated", true)
          .putBoolean("countdownStyleV061Migrated", true)
          .apply()
      }
      val compact = !isLockScreen && layout == "slim"
      val horizontal = !isLockScreen && (compact || layout == "full")
      val micro = !isLockScreen && (fit.width < 210 || fit.height < 55)
      val focusScale = if (isLockScreen) 1f else when (prefs.getString("focus", "next")) {
        "all" -> .85f
        "balanced" -> .93f
        else -> 1f
      }
      val effectiveCountdown = countdownStyle
      val homeCircle = !isLockScreen && effectiveCountdown == "circle"
      // Only use a fixed round badge when there is room without clipping the countdown.
      val roundBadge = homeCircle && layout == "full" && fit.height >= 180 &&
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
      val showBrand = isLockScreen || (!compact && fit.width >= 155 && fit.height >= 145)
      val locationInHeader = !isLockScreen && showBrand && layout == "full" && fit.width >= 280
      val comfortableWide = !isLockScreen && layout == "full" && fit.width >= 275 &&
        fit.height >= 155 && context.resources.configuration.fontScale <= 1.15f
      val tallerStrip = comfortableWide && fit.width >= 310 && fit.height >= 170 &&
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S

      bindLaunchIntent(context, views)
      if (!isLockScreen) {
        views.setInt(R.id.widget_root, "setLayoutDirection", if (locale == "ar") View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR)
        applyTheme(views, theme)
        if (comfortableWide) {
          val secondarySize = if (tallerStrip) 12f else 11f
          listOf(R.id.widget_brand_subtitle, R.id.widget_date, R.id.widget_hijri,
            R.id.widget_next_label, R.id.widget_time_label, R.id.widget_countdown_label,
            R.id.widget_location).forEach { id ->
            views.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, secondarySize)
          }
          views.setTextViewTextSize(R.id.widget_next_secondary, TypedValue.COMPLEX_UNIT_SP, secondarySize + 1f)
          if (theme == "ivory") {
            val readableGold = Color.rgb(115, 82, 38)
            listOf(R.id.widget_brand_subtitle, R.id.widget_hijri, R.id.widget_next_label,
              R.id.widget_time_label, R.id.widget_next_secondary).forEach { views.setTextColor(it, readableGold) }
          }
        }
        if (tallerStrip && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          views.setViewLayoutHeight(R.id.widget_prayer_strip, 56f, TypedValue.COMPLEX_UNIT_DIP)
        }
        views.setViewVisibility(R.id.widget_hero_art, if (showLogo) View.VISIBLE else View.GONE)
        // RemoteViews backgrounds can replace the padding set in XML.
        val density = context.resources.displayMetrics.density
        val edge = ((if (fit.tiny && compact) 5 else if (compact) 8 else if (fit.width < 180) 9 else 12) * density).toInt()
        val top = ((if (fit.tiny && compact) 2 else if (compact) 4 else 10) * density).toInt()
        views.setViewPadding(R.id.widget_root, edge, top, edge, top)
      }
      views.setViewVisibility(R.id.widget_logo, if (showLogo && isLockScreen) View.VISIBLE else View.GONE)
      views.setTextViewText(R.id.widget_header, "HASSOUN")
      views.setTextViewText(R.id.widget_brand_subtitle, if (locale == "ar") "وندسور • كندا" else "WINDSOR • CANADA")
      if (!isLockScreen) {
        views.setViewVisibility(R.id.widget_brand_row, if (showBrand) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_header_rule, if (showBrand && layout == "full") View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_time_label, if (horizontal && !micro && next != null) View.VISIBLE else View.GONE)
        views.setTextViewText(R.id.widget_time_label, if (locale == "ar") "الأذان" else "ADHAN")
        views.setTextViewText(R.id.widget_countdown_label, if (locale == "ar") "الوقت المتبقي" else "TIME LEFT")
        views.setViewVisibility(R.id.widget_countdown_label, if (horizontal && !micro && !roundBadge) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_countdown_panel, if (next != null && showCountdown) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_brand_subtitle, if (showLocation && locationInHeader) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_following_row, View.GONE)
      }

      if (!isLockScreen) views.setViewVisibility(R.id.widget_next_suffix, View.GONE)

      if (next == null) {
        views.setTextViewText(R.id.widget_next_label, if (locale == "ar") "مواقيت الصلاة" else "PRAYER TIMES")
        views.setTextViewText(R.id.widget_next_name, if (locale == "ar") "افتح Hassoun" else "Open Hassoun")
        views.setTextViewText(R.id.widget_next_secondary, if (locale == "ar") "للمزامنة" else "to sync prayer times")
        views.setViewVisibility(R.id.widget_next_secondary, if (compact) View.GONE else View.VISIBLE)
        views.setTextViewText(R.id.widget_next_time, "")
        views.setViewVisibility(R.id.widget_countdown, View.GONE)
        views.setViewVisibility(R.id.widget_prayer_strip, View.GONE)
      } else {
        views.setTextViewText(R.id.widget_next_label, if (locale == "ar") "الصلاة القادمة" else "NEXT PRAYER")
        if (!isLockScreen) views.setViewVisibility(R.id.widget_next_label, if (micro && compact) View.GONE else View.VISIBLE)
        views.setTextViewText(R.id.widget_next_name, next.name)
        val secondaryName = if (locale == "ar") englishNames[next.key] ?: next.key else arabicNames[next.key] ?: next.key
        val showSecondName = showArabicNames && !compact && (isLockScreen || (layout == "vertical" && fit.height >= 275) || (layout != "vertical" && fit.height >= 165))
        views.setTextViewText(R.id.widget_next_secondary, if (showSecondName) secondaryName else "")
        views.setViewVisibility(R.id.widget_next_secondary, if (showSecondName) View.VISIBLE else View.GONE)
        views.setTextViewText(R.id.widget_next_time, formatWidgetClock(next.timeText))

        val requestedScale = when (timeSize) { "small" -> .82f; "medium" -> .91f; "xlarge" -> 1.12f; else -> 1f }
        // Prefer readable numbers over overflowing a launcher cell at large text settings.
        val tight = !isLockScreen && (fit.width < 205 || compact || fit.height < 160)
        val sizeScale = if (tight) requestedScale.coerceAtMost(1f) else requestedScale
        val timeSp = when {
          isLockScreen -> 24f
          compact -> when { fit.width < 155 -> 13f; micro -> 16f; fit.width < 300 -> 22f; else -> 26f }
          layout == "full" -> if (fit.width < 340) 31f else 34f
          layout == "vertical" -> if (fit.height < 275) 25f else if (fit.width < 180) 31f else 37f
          fit.height < 165 -> 24f
          fit.height < 180 -> 29f
          else -> 37f
        }
        val prayerNameSp = when {
          isLockScreen -> 24f
          compact -> when { fit.width < 155 -> 12f; micro -> 14f; fit.width < 300 -> 17f; else -> 22f }
          layout == "full" -> if (fit.width < 340) 23f else 27f
          layout == "vertical" -> if (fit.height < 275) 18f else if (fit.width < 180) 22f else 27f
          fit.height < 165 -> 18f
          fit.height < 180 -> 21f
          else -> 26f
        }
        views.setTextViewTextSize(R.id.widget_next_time, TypedValue.COMPLEX_UNIT_SP, timeSp * sizeScale * focusScale)
        views.setTextViewTextSize(R.id.widget_next_name, TypedValue.COMPLEX_UNIT_SP, prayerNameSp * sizeScale * focusScale)

        val delay = (next.targetMillis - System.currentTimeMillis()).coerceAtLeast(0L)
        val legacyCountdownText = if (theme == "ivory") Color.rgb(181, 126, 42) else Color.rgb(242, 201, 111)
        if (showCountdown) {
          views.setViewVisibility(R.id.widget_countdown, View.VISIBLE)
          val countFormat = when {
            !isLockScreen && (horizontal || homeCircle) -> "%s"
            !isLockScreen -> if (locale == "ar") "%s متبقي" else "%s LEFT"
            effectiveCountdown == "minimal" -> if (locale == "ar") "%s متبقي" else "%s left"
            effectiveCountdown == "pill" -> if (locale == "ar") "⏳ %s متبقي" else "⏳ %s left"
            else -> if (locale == "ar") "%s\nمتبقي" else "%s\nLEFT"
          }
          views.setChronometer(R.id.widget_countdown, SystemClock.elapsedRealtime() + delay, countFormat, true)
          if (isLockScreen) {
            val background = when (effectiveCountdown) {
              "minimal" -> R.drawable.hassoun_widget_countdown_minimal
              "pill" -> R.drawable.hassoun_widget_countdown
              else -> if (theme == "ivory") R.drawable.hassoun_widget_countdown_circle_light else R.drawable.hassoun_widget_countdown_circle_dark
            }
            views.setInt(R.id.widget_countdown, "setBackgroundResource", background)
          } else {
            val density = context.resources.displayMetrics.density
            val side = (if (compact && fit.width < 190) 7 else if (horizontal) 2 else 12).let { (it * density).toInt() }
            val vertical = (if (micro) 2 else if (compact || fit.height < 160 || (layout == "vertical" && fit.height < 275)) 4 else 7).let { (it * density).toInt() }
            val panelBackground = when {
              roundBadge -> android.R.color.transparent
              homeCircle -> R.drawable.hassoun_widget_home_countdown_outline
              effectiveCountdown == "minimal" -> R.drawable.hassoun_widget_countdown_minimal
              else -> R.drawable.hassoun_widget_timer_mock
            }
            val badgeBackground = when {
              !roundBadge -> android.R.color.transparent
              theme == "ivory" -> R.drawable.hassoun_widget_countdown_circle_light
              else -> R.drawable.hassoun_widget_countdown_circle_dark
            }
            views.setInt(R.id.widget_countdown_panel, "setBackgroundResource", panelBackground)
            views.setInt(R.id.widget_countdown, "setBackgroundResource", badgeBackground)
            val padX = if (roundBadge) 0 else side
            val padY = if (roundBadge) 0 else vertical
            views.setViewPadding(R.id.widget_countdown_panel, padX, padY, padX, padY)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
              val badgeSize = if (roundBadge) 58f else -2f // WRAP_CONTENT
              val badgeUnit = if (roundBadge) TypedValue.COMPLEX_UNIT_DIP else TypedValue.COMPLEX_UNIT_PX
              views.setViewLayoutWidth(R.id.widget_countdown, badgeSize, badgeUnit)
              views.setViewLayoutHeight(R.id.widget_countdown, badgeSize, badgeUnit)
            }
          }
          val countdownSp = when {
            isLockScreen && effectiveCountdown != "circle" -> 10f
            isLockScreen -> 15f
            roundBadge -> 12f
            compact && fit.width < 155 -> 10f
            compact && micro -> 12f
            compact -> 15f
            tallerStrip -> 22f
            comfortableWide -> 19f
            layout == "full" -> if (fit.width < 340) 17f else 19f
            fit.height < 150 || (layout == "vertical" && fit.height < 275) -> 12f
            else -> 15f
          }
          views.setTextViewTextSize(R.id.widget_countdown, TypedValue.COMPLEX_UNIT_SP, countdownSp)
          views.setTextColor(R.id.widget_countdown, when {
            isLockScreen -> legacyCountdownText
            (homeCircle || effectiveCountdown == "minimal") && theme == "ivory" -> Color.rgb(20, 72, 61)
            else -> Color.rgb(255, 247, 225)
          })
          if (!isLockScreen && (homeCircle || effectiveCountdown == "minimal") && theme == "ivory") {
            views.setTextColor(R.id.widget_countdown_label, Color.rgb(112, 81, 31))
          }
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            views.setChronometerCountDown(R.id.widget_countdown, true)
          }
        } else {
          views.setViewVisibility(R.id.widget_countdown, View.GONE)
        }

        val showStrip = (fit.allPrayers && showAllPrayers) || isLockScreen
        views.setViewVisibility(R.id.widget_prayer_strip, if (showStrip) View.VISIBLE else View.GONE)
        if (showStrip) {
          bindPrayerStrip(context, views, next.day, locale, next.key, isLockScreen, theme, showArabicNames && (layout != "vertical" || fit.height >= 255 || isLockScreen), highlightNext, if (isLockScreen) "lock" else layout, if (tallerStrip) 12.5f else if (comfortableWide) 10.5f else null)
        } else if (!isLockScreen && layout == "full") {
          val following = schedule?.let { findFollowingPrayer(it, next, locale) }
          if (following != null) {
            views.setViewVisibility(R.id.widget_following_row, View.VISIBLE)
            views.setTextViewText(R.id.widget_following_label, if (locale == "ar") "الصلاة التي تليها" else "AFTER NEXT")
            views.setTextViewText(R.id.widget_following_name, following.name)
            views.setTextViewText(R.id.widget_following_time, formatWidgetClock(following.timeText))
            val followingColor = if (theme == "ivory") Color.rgb(13, 83, 66) else Color.rgb(239, 207, 132)
            for(id in listOf(R.id.widget_following_label, R.id.widget_following_name, R.id.widget_following_time)) {
              views.setTextColor(id, followingColor)
            }
          }
        }
      }

      val hideDates = !isLockScreen && !fit.metadata
      val now = Date()
      if (!hideDates && showGregorian) {
        views.setViewVisibility(R.id.widget_date, View.VISIBLE)
        views.setTextViewText(R.id.widget_date, gregorianLabel(now, locale, !isLockScreen))
      } else {
        views.setViewVisibility(R.id.widget_date, View.GONE)
      }
      if (!hideDates && showHijri) {
        views.setViewVisibility(R.id.widget_hijri, View.VISIBLE)
        views.setTextViewText(R.id.widget_hijri, hijriLabel(now, locale))
      } else {
        views.setViewVisibility(R.id.widget_hijri, View.GONE)
      }
      views.setViewVisibility(R.id.widget_location, if (!hideDates && showLocation && !locationInHeader) View.VISIBLE else View.GONE)
      views.setTextViewText(R.id.widget_location, if (locale == "ar") "وندسور، كندا" else "Windsor, Canada")

      return views
    }

    private fun findFollowingPrayer(schedule: JSONObject, current: PrayerMoment, locale: String): PrayerMoment? {
      val currentIndex = prayerKeys.indexOf(current.key)
      if (currentIndex < 0) return null

      var nextDateKey = current.dateKey
      var nextDay = current.day
      var nextKey = prayerKeys.getOrNull(currentIndex + 1)

      if (nextKey == null) {
        val dateParser = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = toronto }
        val currentDate = dateParser.parse(current.dateKey) ?: return null
        val calendar = Calendar.getInstance(toronto).apply { time = currentDate; add(Calendar.DAY_OF_YEAR, 1) }
        nextDateKey = dateParser.format(calendar.time)
        val prayerRoot = schedule.optJSONObject("prayer_times") ?: schedule
        nextDay = prayerRoot.optJSONObject(nextDateKey) ?: return null
        nextKey = "fajr"
      }

      val rawTime = nextDay.optString(nextKey, "")
      val match = Regex("^(\\d{1,2}):(\\d{2})").find(rawTime) ?: return null
      val normalizedTime = "${match.groupValues[1].padStart(2, '0')}:${match.groupValues[2]}"
      val dateTime = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).apply {
        timeZone = toronto
        isLenient = false
      }.parse("$nextDateKey $normalizedTime") ?: return null
      val displayName = if (locale == "ar") arabicNames[nextKey] ?: nextKey else englishNames[nextKey] ?: nextKey
      return PrayerMoment(nextKey, displayName, rawTime, dateTime.time, nextDateKey, nextDay)
    }

    private fun bindPrayerStrip(
      context: Context,
      views: RemoteViews,
      day: JSONObject,
      locale: String,
      nextKey: String,
      lockScreen: Boolean,
      theme: String,
      showArabic: Boolean,
      highlightNext: Boolean,
      layout: String,
      wideStripSp: Float?
    ) {
      val ids = listOf(R.id.widget_prayer_fajr, R.id.widget_prayer_dhuhr, R.id.widget_prayer_asr, R.id.widget_prayer_maghrib, R.id.widget_prayer_isha)
      val verticalRows = listOf(R.id.widget_prayer_fajr_row, R.id.widget_prayer_dhuhr_row, R.id.widget_prayer_asr_row, R.id.widget_prayer_maghrib_row, R.id.widget_prayer_isha_row)
      val verticalSecondary = listOf(R.id.widget_prayer_fajr_secondary, R.id.widget_prayer_dhuhr_secondary, R.id.widget_prayer_asr_secondary, R.id.widget_prayer_maghrib_secondary, R.id.widget_prayer_isha_secondary)
      val verticalTimes = listOf(R.id.widget_prayer_fajr_time, R.id.widget_prayer_dhuhr_time, R.id.widget_prayer_asr_time, R.id.widget_prayer_maghrib_time, R.id.widget_prayer_isha_time)
      val density = context.resources.displayMetrics.density
      val baseText = if (theme == "ivory") Color.rgb(20, 72, 61) else Color.rgb(247, 241, 222)
      val activeText = if (theme == "ivory") Color.rgb(13, 83, 66) else Color.rgb(239, 207, 132)

      prayerKeys.zip(ids).forEachIndexed { index, (key, id) ->
        val name = englishNames[key] ?: key
        val arabic = arabicNames[key] ?: ""
        val time = formatWidgetClock(day.optString(key, "--:--"))
        val mainName = if (locale == "ar") arabic else name
        val companion = if (locale == "ar") name else arabic
        val title = when {
          layout == "vertical" -> mainName
          !lockScreen && showArabic -> "$mainName\n$companion\n\u2066$time\u2069"
          else -> "$mainName\n\u2066$time\u2069"
        }
        views.setTextViewText(id, title)
        if (lockScreen) {
          views.setTextViewCompoundDrawables(id, 0, prayerIcons[key] ?: 0, 0, 0)
          views.setInt(id, "setCompoundDrawablePadding", 3)
        }

        val active = highlightNext && key == nextKey
        views.setTextColor(id, if (active) activeText else baseText)
        val chipBackground = when {
          active && theme == "ivory" -> R.drawable.hassoun_widget_prayer_chip_active_light
          active -> R.drawable.hassoun_widget_prayer_chip_active_dark
          theme == "ivory" -> R.drawable.hassoun_widget_prayer_chip_light
          else -> R.drawable.hassoun_widget_prayer_chip_dark
        }
        if (layout == "vertical") {
          val row = verticalRows[index]
          val timeId = verticalTimes[index]
          val secondary = verticalSecondary[index]
          views.setTextViewText(secondary, companion)
          views.setTextColor(secondary, if (active) activeText else baseText)
          views.setViewVisibility(secondary, if (showArabic) View.VISIBLE else View.GONE)
          views.setInt(row, "setBackgroundResource", chipBackground)
          val pad = (7 * density).toInt()
          views.setViewPadding(row, pad, 0, pad, 0)
          views.setTextViewText(timeId, "\u2066$time\u2069")
          views.setTextColor(timeId, if (active) activeText else baseText)
        } else {
          views.setInt(id, "setBackgroundResource", chipBackground)
          if (!lockScreen) {
            val pad = (2 * density).toInt()
            views.setViewPadding(id, pad, pad, pad, pad)
          }
        }
        val stripSp = wideStripSp ?: if (lockScreen) 8.5f else if (layout == "vertical") 11f else 9.5f
        views.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, stripSp)
      }
    }

    private fun applyTheme(views: RemoteViews, theme: String) {
      val light = theme == "ivory"
      val background = when (theme) {
        "ivory" -> R.drawable.hassoun_widget_bg_ivory
        "ocean" -> R.drawable.hassoun_widget_bg_ocean
        "sunset" -> R.drawable.hassoun_widget_bg_sunset
        "midnight" -> R.drawable.hassoun_widget_bg_midnight
        else -> R.drawable.hassoun_widget_bg
      }
      views.setInt(R.id.widget_root, "setBackgroundResource", background)

      val text = if (light) Color.rgb(20, 72, 61) else Color.rgb(250, 245, 230)
      val subtext = if (light) Color.rgb(148, 104, 45) else Color.rgb(218, 193, 132)
      val ids = listOf(
        R.id.widget_header, R.id.widget_brand_subtitle, R.id.widget_next_name,
        R.id.widget_next_secondary, R.id.widget_next_time, R.id.widget_next_suffix, R.id.widget_date,
        R.id.widget_hijri, R.id.widget_location
      )
      ids.forEach { views.setTextColor(it, text) }
      views.setTextColor(R.id.widget_time_label, subtext)
      views.setTextColor(R.id.widget_countdown_label, Color.rgb(241, 211, 146))
      views.setTextColor(R.id.widget_next_label, if (light) Color.rgb(175, 126, 57) else Color.rgb(226, 190, 112))
      views.setTextColor(R.id.widget_brand_subtitle, subtext)
      views.setTextColor(R.id.widget_next_secondary, subtext)
      views.setTextColor(R.id.widget_date, text)
      views.setTextColor(R.id.widget_hijri, subtext)
      views.setTextColor(R.id.widget_location, subtext)
      views.setTextColor(R.id.widget_countdown, if (light) Color.rgb(20, 72, 61) else Color.rgb(246, 222, 161))
    }

    private fun bindLaunchIntent(context: Context, views: RemoteViews) {
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: Intent(context, Class.forName("ca.wopt.windsorprayertimes.MainActivity"))
      launch.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
      launch.putExtra("hassoun_widget_launch", true)
      val pending = PendingIntent.getActivity(
        context,
        7200,
        launch,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_root, pending)
    }

    private fun loadSchedule(context: Context): JSONObject? = try {
      val file = File(context.filesDir, HassounWidgetStore.SCHEDULE_FILE)
      if (!file.exists()) null else JSONObject(file.readText())
    } catch (_: Exception) {
      null
    }

    private fun findNextPrayer(schedule: JSONObject, locale: String): PrayerMoment? {
      val zone = toronto
      val now = Calendar.getInstance(zone)
      val dateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = zone }
      repeat(3) { offset ->
        val date = (now.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, offset) }
        val key = dateFormat.format(date.time)
        val day = schedule.optJSONObject(key) ?: return@repeat
        prayerKeys.forEach { prayerKey ->
          val raw = day.optString(prayerKey, "")
          val target = parseTarget(date, raw, zone) ?: return@forEach
          if (target.timeInMillis > now.timeInMillis) {
            return PrayerMoment(
              prayerKey,
              if (locale == "ar") arabicNames[prayerKey] ?: prayerKey else englishNames[prayerKey] ?: prayerKey,
              raw,
              target.timeInMillis,
              key,
              day
            )
          }
        }
      }
      return null
    }

    private fun parseTarget(day: Calendar, raw: String, zone: TimeZone): Calendar? {
      val parts = raw.trim().split(":")
      if (parts.size != 2) return null
      val hour = parts[0].toIntOrNull() ?: return null
      val minute = parts[1].toIntOrNull() ?: return null
      return (day.clone() as Calendar).apply {
        timeZone = zone
        set(Calendar.HOUR_OF_DAY, hour)
        set(Calendar.MINUTE, minute)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
    }

    /** Prayer schedule times are always 12-hour without a visible period marker. */
    private fun formatWidgetClock(raw: String): String {
      val parts = raw.split(":")
      if (parts.size != 2) return "–"
      val hour24 = parts[0].toIntOrNull() ?: return "–"
      val minute = parts[1].toIntOrNull() ?: return "–"
      if (hour24 !in 0..23 || minute !in 0..59) return "–"
      val hour = (hour24 % 12).let { if (it == 0) 12 else it }
      return String.format(Locale.US, "%d:%02d", hour, minute)
    }

    private fun gregorianLabel(date: Date, locale: String, short: Boolean = false): String {
      val fmt = SimpleDateFormat(if (short) (if (locale == "ar") "d MMM" else "MMM d") else "EEE, MMM d, yyyy", if (locale == "ar") Locale("ar") else Locale.US).apply { timeZone = toronto }
      return fmt.format(date)
    }

    private fun hijriLabel(date: Date, locale: String): String {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        return try {
          val cal = android.icu.util.IslamicCalendar()
          cal.timeZone = android.icu.util.TimeZone.getTimeZone("America/Toronto")
          cal.time = date
          val year = cal.get(android.icu.util.Calendar.YEAR)
          val month = cal.get(android.icu.util.Calendar.MONTH).coerceIn(0, 11)
          val day = cal.get(android.icu.util.Calendar.DAY_OF_MONTH)
          val enMonths = arrayOf("Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah")
          val arMonths = arrayOf("محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة")
          if (locale == "ar") "$year • $day ${arMonths[month]}" else "$year • $day ${enMonths[month]}"
        } catch (_: Exception) {
          "Hijri"
        }
      }
      return "Hijri"
    }

    private fun scheduleNextRefresh(context: Context, atMillis: Long) {
      val alarm = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, HassounPrayerWidgetProvider::class.java).apply { action = HassounWidgetStore.ACTION_REFRESH }
      val pending = PendingIntent.getBroadcast(
        context,
        7301,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      try {
        alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pending)
      } catch (_: SecurityException) {
        alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pending)
      }
    }
  }
}
