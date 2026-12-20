package id.avara.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;

/* Notifikasi tetap "Catat cepat": tombol Catat dengan kolom balas (seperti membalas chat). Teks yang diketik
   diterima AvaraBalasReceiver dan disimpan ke antrean HP; Avara memprosesnya sebagai USULAN yang diperiksa
   dulu (src/lib/finance/notifBalas.js). Notifikasi ini hanya menulis: tidak menampilkan saldo atau transaksi. */
final class AvaraCatatCepat {
    static final String KANAL = "avara_catat_cepat";
    static final int ID = 7101;
    static final String KUNCI_TEKS = "teks";
    static final String AKSI_BALAS = "id.avara.app.CATAT_BALAS";
    private static final String PREF = "catat_cepat";

    private AvaraCatatCepat() { }

    static boolean aktif(Context c) {
        return AvaraNotifPendengar.prefs(c).getBoolean(PREF, false);
    }

    /* Nyalakan: simpan pilihan lalu tampilkan. Matikan: simpan pilihan lalu hapus notifikasinya. */
    static void atur(Context c, boolean hidup) {
        AvaraNotifPendengar.prefs(c).edit().putBoolean(PREF, hidup).apply();
        if (hidup) tampil(c, null);
        else NotificationManagerCompat.from(c).cancel(ID);
    }

    /* `status` (boleh null) menggantikan teks petunjuk, mis. konfirmasi balasan terakhir. Dipanggil ulang setelah
       tiap balasan agar kolom balas kembali siap; tanpa izin notifikasi tidak melakukan apa pun. */
    static void tampil(Context c, String status) {
        if (!aktif(c)) return;
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        if (!nm.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel kanal = new NotificationChannel(KANAL, "Catat cepat", NotificationManager.IMPORTANCE_LOW);
            kanal.setDescription("Notifikasi tetap dengan kolom balas untuk mencatat transaksi.");
            kanal.setShowBadge(false);
            kanal.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            NotificationManager mgr = c.getSystemService(NotificationManager.class);
            if (mgr != null) mgr.createNotificationChannel(kanal);
        }
        int flagBalas = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        Intent balas = new Intent(c, AvaraBalasReceiver.class).setAction(AKSI_BALAS);
        PendingIntent piBalas = PendingIntent.getBroadcast(c, 0, balas, flagBalas);
        RemoteInput masukan = new RemoteInput.Builder(KUNCI_TEKS).setLabel("-5000 kopi").build();
        NotificationCompat.Action aksi = new NotificationCompat.Action.Builder(R.drawable.ic_tile_catat, "Catat", piBalas)
                .addRemoteInput(masukan)
                .setAllowGeneratedReplies(false)
                .build();

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, KANAL)
                .setSmallIcon(R.drawable.ic_tile_catat)
                .setContentTitle("Catat cepat")
                .setContentText(status != null ? status : "Ketuk untuk mencatat")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(
                        status != null ? status : "Ketik, misalnya -5000 kopi atau +2jt gaji"))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setLocalOnly(true)
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPublicVersion(new NotificationCompat.Builder(c, KANAL)
                        .setSmallIcon(R.drawable.ic_tile_catat)
                        .setContentTitle("Catat cepat")
                        .build())
                .addAction(aksi);

        /* Tombol mik: membuka halaman Avara AI dan langsung mendengar (id.avara.app://ai?mic=1). Mik tidak bisa merekam
           di dalam notifikasi, jadi tombol ini membuka aplikasi. Peluncuran lewat PendingIntent.getActivity diizinkan
           Android 12+ (yang dilarang hanya penerima siaran yang membuka layar). */
        Intent tanya = new Intent(Intent.ACTION_VIEW, Uri.parse("id.avara.app://ai?mic=1&t=" + System.currentTimeMillis()));
        tanya.setClass(c, MainActivity.class);
        tanya.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        b.addAction(new NotificationCompat.Action.Builder(R.drawable.ic_tile_ai, "Tanya AI",
                PendingIntent.getActivity(c, 2, tanya, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());

        /* Gaya notifikasi Klasik (Xiaomi) menyembunyikan tombol aksi, jadi mengetuk notifikasinya sendiri membuka form Catat. */
        Intent buka = new Intent(Intent.ACTION_VIEW, Uri.parse("id.avara.app://catat?jenis=keluar&t=" + System.currentTimeMillis()));
        buka.setClass(c, MainActivity.class);
        buka.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        b.setContentIntent(PendingIntent.getActivity(c, 1, buka, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        try {
            nm.notify(ID, b.build());
        } catch (SecurityException ignore) { }
    }
}
