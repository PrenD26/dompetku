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
    static final String PAKET_BALAS = "avara-balas";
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
                p.edit().putString("antrean", pangkas(antrean).toString()).apply();
            } catch (Exception ignore) { }
        }
    }

    /* Antrean dibatasi BATAS_ANTREAN: yang paling lama dibuang dulu, tetapi ketikan pengguna (balasan) dipertahankan
       selama masih ada notifikasi biasa yang bisa dibuang. */
    static JSONArray pangkas(JSONArray a) throws org.json.JSONException {
        int lebih = a.length() - BATAS_ANTREAN;
        if (lebih <= 0) return a;
        JSONArray sisa = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            if (lebih > 0 && !PAKET_BALAS.equals(o.optString("paket"))) { lebih--; continue; }
            sisa.put(o);
        }
        if (lebih <= 0) return sisa;
        JSONArray hasil = new JSONArray();
        for (int i = lebih; i < sisa.length(); i++) hasil.put(sisa.get(i));
        return hasil;
    }

    /* Ketikan dari kolom balas notifikasi "Catat cepat" (AvaraBalasReceiver): masuk antrean yang sama dengan notifikasi
       dompet digital, dibaca JS lewat `ambil` dan diperiksa pengguna sebelum jadi transaksi. */
    static boolean tambahBalasan(android.content.Context c, String teks) {
        synchronized (KUNCI) {
            SharedPreferences p = prefs(c);
            try {
                JSONArray antrean = new JSONArray(p.getString("antrean", "[]"));
                long sekarang = System.currentTimeMillis();
                JSONObject o = new JSONObject();
                o.put("id", PAKET_BALAS + "|" + sekarang + "|" + Integer.toHexString(new java.util.Random().nextInt()));
                o.put("paket", PAKET_BALAS);
                o.put("judul", "Catat cepat");
                o.put("isi", teks);
                o.put("waktu", sekarang);
                antrean.put(o);
                return p.edit().putString("antrean", pangkas(antrean).toString()).commit();
            } catch (Exception e) {
                return false;
            }
        }
    }

    static int jumlahBalasan(android.content.Context c) {
        synchronized (KUNCI) {
            try {
                JSONArray antrean = new JSONArray(prefs(c).getString("antrean", "[]"));
                int n = 0;
                for (int i = 0; i < antrean.length(); i++) if (PAKET_BALAS.equals(antrean.getJSONObject(i).optString("paket"))) n++;
                return n;
            } catch (Exception e) {
                return 0;
            }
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
