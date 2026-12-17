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
  if (width < 200 || height < 115 || preferred in setOf("slim", "compact", "next")) {
    return WidgetFit("slim", width, height, false, false, tiny)
  }
  if (height >= 190 && (preferred == "vertical" || height >= width * 1.35)) {
    return WidgetFit("vertical", width, height, true, height >= 270, tiny)
  }
  if (width >= 320 && height >= 190 && preferred != "square") {
    return WidgetFit("full", width, height, true, true, tiny)
  }
  return WidgetFit("square", width, height, width >= 230 && height >= 155, false, tiny)
}
