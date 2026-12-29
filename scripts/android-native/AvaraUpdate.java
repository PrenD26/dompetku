package id.avara.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* Pemeriksaan pembaruan APK di latar belakang (khusus APK): WorkManager memanggil
   AvaraUpdateWorker sehari sekali saat ada internet, lalu notifikasi muncul bila rilis
   GitHub lebih baru dari versi terpasang. Pilihan dan versi yang sudah diberitahukan
   disimpan di SharedPreferences; feed rilisnya sama dengan src/lib/view/apkUpdate.js. */
final class AvaraUpdate {
    static final String KERJA = "avara_update";
    static final String KANAL = "avara_update";
    static final int ID = 7102;
    private static final String PREF = "avara_update";
    private static final Pattern ENTRI = Pattern.compile("<entry\\b[\\s\\S]*?</entry>");
    private static final Pattern HREF = Pattern.compile("href=\"[^\"]*/releases/tag/([^\"]+)\"");
    private static final Pattern VERSI = Pattern.compile("^\\d+\\.\\d+\\.\\d+$");

    private AvaraUpdate() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    static boolean aktif(Context c) {
        return prefs(c).getBoolean("aktif", true);
    }

    static String terakhir(Context c) {
        return prefs(c).getString("terakhir", "");
    }

    static void simpanTerakhir(Context c, String versi) {
        prefs(c).edit().putString("terakhir", versi).apply();
    }

    static void atur(Context c, boolean hidup) {
        prefs(c).edit().putBoolean("aktif", hidup).apply();
        if (hidup) jadwalkan(c);
        else {
            batal(c);
            NotificationManagerCompat.from(c).cancel(ID);
        }
    }

    /* Dijalankan saat aplikasi dibuka dan setelah HP restart; jadwal lama tidak digandakan. */
    static void pastikan(Context c) {
        if (aktif(c)) jadwalkan(c);
    }

    static void jadwalkan(Context c) {
        Constraints batas = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest kerja = new PeriodicWorkRequest.Builder(AvaraUpdateWorker.class, 1, TimeUnit.DAYS)
                .setConstraints(batas)
                .setInitialDelay(1, TimeUnit.HOURS)
                .build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(KERJA, ExistingPeriodicWorkPolicy.KEEP, kerja);
    }

    static void batal(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork(KERJA);
    }

    static String ambilFeed() throws IOException {
        HttpURLConnection k = (HttpURLConnection) new URL(
                "https://github.com/" + AvaraUpdateRepo.REPO + "/releases.atom").openConnection();
        k.setConnectTimeout(15000);
        k.setReadTimeout(20000);
        k.setInstanceFollowRedirects(true);
        k.setRequestProperty("Accept", "application/atom+xml");
        try {
            int kode = k.getResponseCode();
            if (kode < 200 || kode >= 300) throw new IOException("HTTP " + kode);
            StringBuilder sb = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(k.getInputStream(), StandardCharsets.UTF_8))) {
                String baris;
                while ((baris = r.readLine()) != null) sb.append(baris).append('\n');
            }
            return sb.toString();
        } finally {
            k.disconnect();
        }
    }

    static String versiTerbaru(String xml) {
        if (xml == null) return null;
        Matcher entri = ENTRI.matcher(xml);
        if (!entri.find()) return null;
        Matcher href = HREF.matcher(entri.group());
        if (!href.find()) return null;
        String tag;
        try { tag = URLDecoder.decode(href.group(1).replace("&amp;", "&"), "UTF-8"); }
        catch (Exception e) { return null; }
        String versi = tag.startsWith("v") ? tag.substring(1) : tag;
        return VERSI.matcher(versi).matches() ? versi : null;
    }

    static int banding(String a, String b) {
        String[] pa = String.valueOf(a).split("\\.");
        String[] pb = String.valueOf(b).split("\\.");
        if (pa.length != 3 || pb.length != 3) return 0;
        try {
            for (int i = 0; i < 3; i++) {
                int d = Integer.parseInt(pa[i]) - Integer.parseInt(pb[i]);
                if (d != 0) return d < 0 ? -1 : 1;
            }
        } catch (NumberFormatException e) {
            return 0;
        }
        return 0;
    }

    static String versiTerpasang(Context c) {
        try {
            String v = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
            return v == null ? "0.0.0" : v;
        } catch (Exception e) {
            return "0.0.0";
        }
    }

    static boolean tampil(Context c, String versi) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager mgr = c.getSystemService(NotificationManager.class);
            NotificationChannel kanal = mgr == null ? null : mgr.getNotificationChannel(KANAL);
            if (kanal == null && mgr != null) {
                kanal = new NotificationChannel(KANAL, "Pembaruan aplikasi", NotificationManager.IMPORTANCE_DEFAULT);
                kanal.setDescription("Pemberitahuan bila ada versi Avara baru.");
                mgr.createNotificationChannel(kanal);
            }
            if (kanal == null || kanal.getImportance() == NotificationManager.IMPORTANCE_NONE) return false;
        }
        Intent buka = new Intent(Intent.ACTION_VIEW, Uri.parse("id.avara.app://update?t=" + System.currentTimeMillis()));
        buka.setClass(c, MainActivity.class);
        buka.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, 3, buka,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, KANAL)
                .setSmallIcon(R.drawable.ic_stat_avara)
                .setContentTitle("Avara v" + versi + " tersedia")
                .setContentText("Ketuk untuk memasang pembaruan.")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(
                        "Versi baru Avara sudah tersedia. Ketuk untuk memasang pembaruan."))
                .setAutoCancel(true)
                .setLocalOnly(true)
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setContentIntent(pi);
        try {
            nm.notify(ID, b.build());
            return true;
        } catch (SecurityException ignore) {
            return false;
        }
    }
}
