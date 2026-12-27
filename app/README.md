# «أنا كويس» — التطبيق

React Native + Expo. عربي RTL، خط Cairo، أرقام لاتينية معزولة.
التصميم جاي من /downloads/atman-handoff.md (16 دور، 16 قرار).

## تشغيل

```
npm install
npx expo start          # Expo Go على الموبايل، أو w للمتصفح
```

## اللي موجود دلوقتي

- `App.tsx` — التطبيق وشاشاته
- `src/theme.ts` — ألوان ومقاسات التصميم (منقول حرفياً من الـhandoff)
- `src/icons.tsx` — أيقونات التصميم نفسها (SVG، عن طريق react-native-svg)
- `src/components/ui.tsx` — الكروت، الزراير الكبيرة، التايلز، صفوف الدوا
- `src/screens/PatientHome.tsx` — الرئيسية بحالتين: كاملة (محمود) ومصغّرة (فاطمة)
- `src/screens/Follower.tsx` — شاشة المتابع
- `src/screens/Report.tsx` — التقرير
- `src/data/sample.ts` — بيانات تجريبية، مفيش سيرفر
- `preview/` — معاينة ويب للتصوير (esbuild + react-native-web)

## معاينة الويب

```
node preview/build.mjs
python3 -m http.server 8899 .
# ثم افتح /preview/index.html
# ?screen=home | min | follower | report
```

مفيش حسابات ولا سيرفر: التنقل بين شاشة المريض والمتابع في النسخة دي عن طريق
اللينك (`?screen=`) في الويب، وضغطة طويلة على صورة المريض في الموبايل.
