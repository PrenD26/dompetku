package id.avara.app;

import android.app.Notification;
import android.content.ComponentName;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/* Menyimpan notifikasi dompet digital di HP ini saja. Isinya baru dibaca aplikasi saat pengguna membuka
   Pengaturan → Catat dari notifikasi; tidak ada yang dikirim ke mana pun dari sini. */
public class AvaraNotifPendengar extends NotificationListenerService {
    /* Hanya paket yang teks notifikasinya sudah dikenali parser (src/lib/finance/notifTx.js). */
    private static final String[] DIPANTAU = {"shopee"};
    private static final int BATAS_ANTREAN = 60;
    private static final int BATAS_SELESAI = 400;
    private static final long UMUR_AWAL_MS = 3L * 24 * 3600 * 1000;
    private static final Object KUNCI = new Object();
    static volatile AvaraNotifPendengar aktif;

    static SharedPreferences prefs(android.content.Context c) {
        return c.getSharedPreferences("avara_notif", MODE_PRIVATE);
    }

    @Override
    public void onListenerConnected() {
        aktif = this;
        ambilYangAda();
    }

    @Override
    public void onListenerDisconnected() {
        aktif = null;
        if (Build.VERSION.SDK_INT >= 24) {
            try { requestRebind(new ComponentName(this, AvaraNotifPendengar.class)); } catch (Exception ignore) { }
        }
    }

    /* Notifikasi yang sudah ada di bilah sebelum pendengar tersambung tidak lewat onNotificationPosted. */
    void ambilYangAda() {
        try {
            StatusBarNotification[] semua = getActiveNotifications();
            if (semua == null) return;
            long batas = System.currentTimeMillis() - UMUR_AWAL_MS;
            for (StatusBarNotification s : semua) if (s.getPostTime() >= batas) simpan(s);
        } catch (Exception ignore) { }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        simpan(sbn);
    }

    private void simpan(StatusBarNotification sbn) {
        String paket = sbn.getPackageName().toLowerCase(Locale.ROOT);
        boolean cocok = false;
        for (String k : DIPANTAU) cocok |= paket.contains(k);
        if (!cocok) return;
        Bundle e = sbn.getNotification().extras;
        CharSequence judul = e.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence isi = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (isi == null) isi = e.getCharSequence(Notification.EXTRA_TEXT);
        if (judul == null && isi == null) return;
        String id = paket + "|" + sbn.getPostTime() + "|" + sbn.getId();
        synchronized (KUNCI) {
            SharedPreferences p = prefs(this);
            try {
                if (p.getString("selesai", "").contains(id)) return;
                JSONArray antrean = new JSONArray(p.getString("antrean", "[]"));
                for (int i = 0; i < antrean.length(); i++) if (id.equals(antrean.getJSONObject(i).optString("id"))) return;
                JSONObject o = new JSONObject();
                o.put("id", id);
                o.put("paket", paket);
                o.put("judul", judul == null ? "" : judul.toString());
                o.put("isi", isi == null ? "" : isi.toString());
                o.put("waktu", sbn.getPostTime());
                antrean.put(o);
                JSONArray baru = antrean;
                if (antrean.length() > BATAS_ANTREAN) {
                    baru = new JSONArray();
                    for (int i = antrean.length() - BATAS_ANTREAN; i < antrean.length(); i++) baru.put(antrean.get(i));
                }
                p.edit().putString("antrean", baru.toString()).apply();
            } catch (Exception ignore) { }
        }
    }

    static String ambil(android.content.Context c) {
        synchronized (KUNCI) { return prefs(c).getString("antrean", "[]"); }
    }

    /* Tandai selesai (dicatat atau diabaikan): keluar dari antrean dan tidak diambil lagi dari bilah. */
    static void selesai(android.content.Context c, JSONArray ids) {
        synchronized (KUNCI) {
            SharedPreferences p = prefs(c);
            try {
                StringBuilder s = new StringBuilder(p.getString("selesai", ""));
                java.util.HashSet<String> buang = new java.util.HashSet<>();
                for (int i = 0; i < ids.length(); i++) { String id = ids.getString(i); buang.add(id); s.append(id).append('\n'); }
                String semua = s.toString();
                if (semua.length() > BATAS_SELESAI * 40) semua = semua.substring(semua.length() - BATAS_SELESAI * 40);
                JSONArray antrean = new JSONArray(p.getString("antrean", "[]"));
                JSONArray sisa = new JSONArray();
                for (int i = 0; i < antrean.length(); i++) {
                    JSONObject o = antrean.getJSONObject(i);
                    if (!buang.contains(o.optString("id"))) sisa.put(o);
                }
                p.edit().putString("antrean", sisa.toString()).putString("selesai", semua).apply();
            } catch (Exception ignore) { }
        }
    }
}
