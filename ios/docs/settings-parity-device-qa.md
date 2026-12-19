# Hassoun iPhone settings candidate: device QA and draft review notes

## On a physical iPhone before App Review
- More → Prayer calculation: in a GPS-calculated location, change the Asr school and an offset. Confirm Home, the next-prayer countdown, widget and newly scheduled prayer alerts use the same times. Relaunch and confirm the preference persists. Check that the official Windsor schedule remains unchanged when in use. Deny location on a fresh install and check that reading, the cached/default schedule and Settings still work.
- More → Displays: tap Pair a display, enter the code shown on a test TV or tablet, then use Manage paired displays from the same browser to verify it is present and test a reversible display setting. Do not use an actual customer's display.
- More → Voice Assistants: open the first-party Alexa setup page in the browser. Do not describe Google Home, automatic smart-home actions, or permanent Alexa account linking as released.
- More → Widgets: choose a preference, add a supported widget through the iOS widget gallery, and verify it renders after a prayer schedule refresh. Test permissions, data and privacy links, Arabic navigation, and VoiceOver.
- Qur’an memorization: verify listening and self-practice still work. Android-only microphone tests are not offered in this iPhone build.
- Qur’an Radio: start Al-Faatiha, confirm audio and Loading/Play/Pause/Resume, and check that switching reciters and reopening the reader don't crash. Test a clipped prayer-time Adhan notification while the device is locked.

## Draft notes (not submitted)
The new features are under More → Settings & Support. Prayer calculation includes a calculation method, Asr school, and minute adjustments for calculated schedules. Official Windsor schedules retain priority where applicable. Nearby Mosques remains separate. Displays and Voice Assistants open first-party setup in the device browser; display pairing uses a six-digit code shown on the external screen. Alexa functionality varies by setup; the app makes no claim of Google Home integration. A real TV/tablet is not required for the core app.

Before submission, verify all documentation links and attach a video taken with a camera showing the real iPhone pairing with a test display when hardware review requires it. Confirm the App Store privacy disclosures, app metadata, and rights for streamed audio or photos reflect what this build actually ships. Include the physical devices tested and test steps; attach demo access only if required and available. These are draft notes, not a claim of device verification or Apple approval. See https://developer.apple.com/app-store/review/guidelines/ and https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/.
