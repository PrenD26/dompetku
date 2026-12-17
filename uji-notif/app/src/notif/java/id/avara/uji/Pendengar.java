package id.avara.uji;

import android.app.Notification;
import android.content.SharedPreferences;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Menyimpan notifikasi aplikasi keuangan di HP saja (APK ini tidak punya izin internet). */
public class Pendengar extends NotificationListenerService {
    private static final String[] DIPANTAU = {"shopee", "dana", "gojek", "gopay", "ovo", "seabank"};

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        String paket = sbn.getPackageName().toLowerCase(Locale.ROOT);
        boolean cocok = false;
        for (String k : DIPANTAU) cocok |= paket.contains(k);
        if (!cocok) return;
        android.os.Bundle e = sbn.getNotification().extras;
        CharSequence judul = e.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence isi = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (isi == null) isi = e.getCharSequence(Notification.EXTRA_TEXT);
        String jam = new SimpleDateFormat("dd/MM HH:mm", Locale.ROOT).format(new Date(sbn.getPostTime()));
        SharedPreferences p = getSharedPreferences("uji", MODE_PRIVATE);
        String log = jam + "  " + paket + "\n" + judul + "\n" + isi + "\n\n" + p.getString("log", "");
        if (log.length() > 8000) log = log.substring(0, 8000);
        p.edit().putString("log", log).apply();
    }
}
