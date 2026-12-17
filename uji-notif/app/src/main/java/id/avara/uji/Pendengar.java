package id.avara.uji;

import android.app.Notification;
import android.content.ComponentName;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Menyimpan notifikasi aplikasi keuangan di HP saja (APK ini tidak punya izin internet). */
public class Pendengar extends NotificationListenerService {
    private static final String[] DIPANTAU = {"shopee", "dana", "gojek", "gopay", "ovo", "seabank"};
    /** Terisi selama sistem menyambungkan pendengar ini; null berarti belum/tidak tersambung. */
    static volatile Pendengar aktif;

    @Override
    public void onListenerConnected() {
        aktif = this;
        SharedPreferences p = getSharedPreferences("uji", MODE_PRIVATE);
        p.edit().putString("tersambung", jam(System.currentTimeMillis())).apply();
        ambilYangAda();
    }

    @Override
    public void onListenerDisconnected() {
        aktif = null;
        getSharedPreferences("uji", MODE_PRIVATE).edit().putString("putus", jam(System.currentTimeMillis())).apply();
        if (Build.VERSION.SDK_INT >= 24) {
            try { requestRebind(new ComponentName(this, Pendengar.class)); } catch (Exception ignore) { }
        }
    }

    /** Notifikasi yang sudah ada di bilah sebelum pendengar tersambung tidak lewat onNotificationPosted. */
    int ambilYangAda() {
        int n = 0;
        try {
            StatusBarNotification[] semua = getActiveNotifications();
            if (semua != null) for (StatusBarNotification s : semua) { proses(s); n++; }
        } catch (Exception e) {
            getSharedPreferences("uji", MODE_PRIVATE).edit().putString("galat", String.valueOf(e)).apply();
        }
        return n;
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        proses(sbn);
    }

    private static String jam(long t) {
        return new SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(new Date(t));
    }

    private void proses(StatusBarNotification sbn) {
        String paket = sbn.getPackageName().toLowerCase(Locale.ROOT);
        SharedPreferences p = getSharedPreferences("uji", MODE_PRIVATE);
        /* Diagnosis: catat nama paket semua notifikasi yang terlihat (tanpa isi) supaya tahu pendengar hidup. */
        String semua = p.getString("paket", "");
        String tanda = "\n" + paket + "\n";
        if (!("\n" + semua).contains(tanda) && semua.length() < 2000) semua = semua + paket + "\n";
        p.edit().putString("paket", semua).putString("terakhir", jam(sbn.getPostTime()) + "  " + paket).apply();

        boolean cocok = false;
        for (String k : DIPANTAU) cocok |= paket.contains(k);
        if (!cocok) return;
        android.os.Bundle e = sbn.getNotification().extras;
        CharSequence judul = e.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence isi = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (isi == null) isi = e.getCharSequence(Notification.EXTRA_TEXT);
        String kunci = paket + "|" + sbn.getPostTime() + "|" + sbn.getId();
        String sudah = p.getString("kunci", "");
        if (sudah.contains(kunci)) return;
        sudah = kunci + "\n" + sudah;
        if (sudah.length() > 2000) sudah = sudah.substring(0, 2000);
        String log = jam(sbn.getPostTime()) + "  " + paket + "\n" + judul + "\n" + isi + "\n\n" + p.getString("log", "");
        if (log.length() > 8000) log = log.substring(0, 8000);
        p.edit().putString("log", log).putString("kunci", sudah).apply();
    }
}
