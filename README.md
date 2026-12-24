# Circle

Circle has three spaces: a live voice call, text chat, and Dot companion mode. The interface, assistant instructions, profile features, and lightweight tools are custom to this app. Connected answers and natural live speech use Gemini through Firebase AI Logic; Circle is not a foundation model trained from scratch.

## Open Circle

Run `Start-Circle.bat` on Windows. It serves Circle at `http://localhost:4173` and opens the browser. Keep Node.js installed and leave the small server running while using the app. This stable localhost origin lets the browser remember microphone permission after you grant it once. The browser must ask for that permission at least once.

## Firebase setup

1. Create a Firebase project and a Web app in the Firebase console. Copy its web app config.
2. Enable Google in Authentication → Sign-in method and add `localhost` under Authentication → Settings → Authorized domains.
3. Create a Firestore database and publish `firestore.rules` from the Firebase console.
4. Enable Firebase AI Logic. Register a reCAPTCHA v3 web app in App Check, then add its site key as `appCheckSiteKey` in the config JSON. (For example, add `"appCheckSiteKey":"your-public-recaptcha-site-key"` next to `apiKey`.)
5. Open Circle → Accounts → Set up Firebase, paste the Web app config JSON, then choose Continue with Google.

The web config is public configuration, not a secret. Do not paste service account credentials or passwords into Circle. Firestore rules in this folder restrict each account document to its matching signed-in UID. Firebase AI Logic requires App Check to be configured for successful model requests.

## Features and limits

- Google sign-in and profile chat sync are cloud features once configured. Local profiles remain available without Firebase.
- Text replies use Gemini with Google Search grounding when Firebase is connected. When it is not, Circle clearly falls back to local sample replies.
- Live is a real-time, natural audio conversation when connected. Firebase’s browser Live API helper is currently a public preview; Google says not to use it in production. Its supported controller currently has stop only, so Circle hides the mute control during calls.
- `/note text` saves a profile note, `/timer 5m` sets a timer, and `/remind 20m call Alex` sets a reminder. Timers and reminders notify in the current page and require Circle to stay open; they are not operating-system or background push reminders.
- Browser speech and audio behavior depend on browser support and settings. Circle does not bypass microphone permission.
