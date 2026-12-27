# anakwis

تطبيق «أنا كويس» — React Native / Expo (Android).

- `app/` — التطبيق الكامل (Expo SDK 58, React Native 0.88).
- `shell-min/` — مشروع اختبار صغير بشاشة واحدة، بلا أي مكتبة إشعارات، يُبنى أولاً للتأكد أن الهيكل يفتح.
- `.github/workflows/android.yml` — بناء APK موقّع بدون EAS، وإرفاقه في Release ليكون التحميل مباشر.

البناء من Actions ← Build signed Android APK ← Run workflow:
- `project_dir`: `shell-min` للاختبار الأول، ثم `app`.
- `version_name` و `version_code`: نسخة أعلى من المثبّتة (آخر نسخة شُحنت: 18).

الأسرار المطلوبة في المستودع: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` — وكلها من نفس مفتاح التوقيع الذي وُقّعت به النسخ المثبّتة على الموبايل.
