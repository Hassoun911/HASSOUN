package ca.wopt.hassounwidget

/** Use effective text space, not the picker/provider name, as the size constraint. */
internal data class WidgetFit(
  val layout: String,
  val width: Int,
  val height: Int,
  val metadata: Boolean,
  val allPrayers: Boolean,
  val tiny: Boolean
)

internal fun widgetFit(preferred: String, rawWidth: Int, rawHeight: Int, fontScale: Float): WidgetFit {
  // Launchers without dimensions start in a conservative compact layout.
  val factor = fontScale.coerceAtLeast(1f)
  val width = (rawWidth / factor).toInt()
  val height = (rawHeight / factor).toInt()
  val tiny = height < 75 || width < 180
  if (width < 155 || height < 115 || preferred in setOf("slim", "compact", "next")) {
    return WidgetFit("slim", width, height, false, false, tiny)
  }
  if (height >= (if (width < 180) 245 else 215) && (preferred == "vertical" || height >= width * 1.35)) {
    return WidgetFit("vertical", width, height, true, height >= 230, tiny)
  }
  if (width >= 300 && height >= 165) {
    return WidgetFit("full", width, height, true, height >= 180, tiny)
  }
  if (width < 200) return WidgetFit("slim", width, height, false, false, tiny)
  return WidgetFit("square", width, height, width >= 200 && height >= 155, false, tiny)
}
