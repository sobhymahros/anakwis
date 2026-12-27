# Data safety — draft answers (Play Console)

1. Does your app collect or share required user data types? -> No
   البيانات بتتخزن محليًا على الجهاز بس ومش بتخرج منه.
2. Location? -> No
3. Personal info (name, email, phone)? -> No. مفيش تسجيل ولا اسم ولا إيميل.
4. Health info? -> No collection. القراءات والأدوية على الجهاز ومش بتُرسل.
5. Financial info? -> No
6. Messages / contacts / photos? -> No
7. App activity or diagnostics (crash logs, analytics)? -> No. مفيش أي SDK تحليلات في نسخة أندرويد.
8. Encrypted in transit? -> لا ينطبق (مفيش نقل بيانات).
9. Data deletion request? -> حذف التطبيق بيمسح كل البيانات. مفيش نسخة عند المطوّر.
10. Medical app? -> تذكير دوا ومتابعة، مش جهاز طبي ولا أداة تشخيص. الاختيار ده في استبيان المحتوى الصحي.
11. Ads -> No.
12. App access -> كل الشاشات مفتوحة، مفيش تسجيل دخول.
