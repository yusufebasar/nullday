# Nullday Gizlilik Politikası ve KVKK Bilgilendirmesi

**Son Güncelleme:** 9 Aralık 2026  
**Uygulama Adı:** Nullday (com.yusufebasar.nullday)  
**İletişim:** yusufebasar@gmail.com

## 1. Genel Bakış ve Sunucusuz Mimari
Nullday, kişisel verilerinizi merkezi bir sunucuda veya harici bir veritabanında depolamayan, yerel-öncelikli (local-first) ve sunucusuz (serverless) bir iOS abonelik ve yenileme takip uygulamasıdır. Girdiğiniz abonelik kayıtları, tutarlar, yenileme tarihleri ve bildirim tercihleri doğrudan kendi cihazınızda (AsyncStorage ve iOS yerel bildirim altyapısı) saklanır.

## 2. Toplanan ve İşlenen Veriler
- Cihaz İçi Abonelik ve Hatırlatma Verileri: Uygulama içinde eklediğiniz abonelik bilgileri ve yerel yenileme hatırlatıcıları yalnızca cihazınızda tutulur; geliştiriciye ait bir sunucuya gönderilmez.
- Uygulama İçi Satın Alımlar (In-App Purchases): Pro plan (nullday_pro_monthly, nullday_pro_yearly, nullday_pro_lifetime) satın alma ve geri yükleme işlemleri Apple App Store ve RevenueCat altyapısı üzerinden yürütülür. Kredi veya banka kartı bilgileriniz uygulama tarafından işlenmez veya saklanmaz; ödeme ve abonelik yetki doğrulaması (nullday_bill_sub_tracker_pro) Apple ve RevenueCat standart süreçleri kapsamında gerçekleşir.
- Yerel Bildirimler: Yenileme tarihlerini hatırlatmak için cihazın yerel bildirim izni (NSUserNotificationsUsageDescription) kullanılabilir.

## 3. 6698 Sayılı KVKK Kapsamında Aydınlatma
6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında, uygulama içi veriler cihazınızda yerel olarak işlenir. Üçüncü taraf altyapılar olan Apple App Store ve RevenueCat aracılığıyla gerçekleşen satın alma/abonelik doğrulama işlemlerine ilişkin veri işleme detayları ilgili hizmet sağlayıcıların gizlilik politikalarına tabidir. KVKK kapsamındaki haklarınız ve sorularınız için yusufebasar@gmail.com adresi üzerinden iletişime geçebilirsiniz.

## 4. Üçüncü Taraf Bağlantılar ve Yasal Metinler
- Kullanım Koşulları (EULA): Standart Apple Lisanslı Uygulama Son Kullanıcı Sözleşmesi geçerlidir (https://www.apple.com/legal/internet-services/itunes/dev/stdeula/).
- Destek: Her türlü soru, geri bildirim veya veri silme/talep bildirimleri için yusufebasar@gmail.com adresine yazabilirsiniz.
