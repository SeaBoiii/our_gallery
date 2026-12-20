# Real-device rehearsal

Run this on real phones before the wedding (and again after any booth change). Everything here has been checked in desktop browsers with phone-sized windows and automated tests; these checks cover what only a real phone, network and venue can show. Use the live site, not `npm run dev`.

Tick a row only when its **pass** condition holds. Note the phone, OS and browser for each.

## Phones and browsers

| Check | Steps | Pass |
|---|---|---|
| iPhone, Safari | Scan the QR card with the Camera app. Make a Polaroid from the camera, then a strip from the camera roll (include a HEIC portrait photo). | Opens straight to the home page; both prints render; the HEIC photo is upright. |
| iPhone, inside WhatsApp | Send the link to yourself in WhatsApp and open it there. Try the booth camera. | Either the camera works, or the error panel offers *Choose a photo instead* and the *open in Safari* hint. A print can still be made and saved. |
| Android, Chrome | Same as the iPhone Safari row on a mid-range phone. | Pinch and drag feel smooth (no visible lag while moving a photo). |
| Instagram / Telegram in-app browser | Open the link from a DM. | Same as the WhatsApp row. |
| Large text | Turn on the phone's largest text size and open the booth. | Buttons and tabs stay readable and tappable; nothing is cut off. |

## Camera booth

| Check | Pass |
|---|---|
| Flip between front and rear cameras during a session. | The view switches; the saved photo of a sign or T-shirt reads the right way round. |
| 4-pose strip with the 3 s and 10 s timers. | Each shot shows a flash, a pause with the shot just taken, and the next pose prompt. |
| Torch on the rear camera (Android, recent iPhone). | The torch button appears only where it works and turns the light on. |
| Dim room (reception lighting). | Faces are visible thanks to the screen flash on the front camera. |
| Deny camera permission, then tap *Choose a photo instead*. | The photo picker opens in the same tap. |

## Saving and sending

| Check | Pass |
|---|---|
| *Save to phone* on iPhone. | The share sheet opens; *Save Image* puts the print in **Photos** (not Files). If no share sheet appears, the press-and-hold view saves it to Photos. |
| *Save to phone* on Android. | The print lands in the gallery app or Downloads. |
| *Send to the wall* on 4G throttled to about 5 Mbit/s (or venue Wi-Fi). | The receipt appears; the print shows as *Developing…* under *Your prints*. |
| Toggle airplane mode for 30 s mid-send, then retry. | *Try again* finishes the same send; only one print reaches `/admin`. |
| Reload the booth halfway through editing. | *Your print is still here → Continue* restores every photo, crop and setting. |
| Approve the print in `/admin` on a phone. | Within about 10 s it shows in the gallery and on the live wall; the guest's ribbon changes to *On the wall*. |

## Prints-only mode (after switching it on)

| Check | Pass |
|---|---|
| Send a print from the booth. | Accepted as normal. |
| An old tab opened before the switch tries to upload. | Refused with a *make your print in the photo booth* message; nothing appears in `/admin`. |
| In `/admin` settings, *Photo booth prints only* shows on. | Switch is on; turning it off and on again works. |

## Venue

| Check | Pass |
|---|---|
| Live wall on the actual projector or TV, from the back of the hall. | Strips and Polaroids are whole (no double frame), captions readable, QR scannable from a back-row seat. |
| Leave `/live` running for 30 minutes. | Slides keep changing every 9 s; the screen does not sleep. |
| Printed QR card at table distance and under venue lighting. | Scans first time on three different phones. |
| Share the gallery link in WhatsApp on iOS and Android. | The new preview card shows (names, *Our journey, through your eyes*, the four-pose strip). |

## Wedding-day dates (rehearse with an admin override)

| Check | Pass |
|---|---|
| Visibility on 21 August only, then 22 only, then both days (use the override in `/admin`). | The booth prints the right date in English and Malay; on *both days* it asks for the date; the gallery shows only visible days. |
