package id.avara.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import androidx.core.app.RemoteInput;

/* Menerima teks dari kolom balas notifikasi "Catat cepat". Hanya menyimpan ke antrean HP (tanpa jaringan); parser
   JavaScript Avara membacanya saat aplikasi dibuka dan menjadikannya usulan yang diperiksa dulu. */
public class AvaraBalasReceiver extends BroadcastReceiver {
    private static final int BATAS_TEKS = 200;
    private static final int BATAS_ECHO = 70;

    @Override
    public void onReceive(Context c, Intent i) {
        if (i == null || !AvaraCatatCepat.AKSI_BALAS.equals(i.getAction())) return;
        Bundle hasil = RemoteInput.getResultsFromIntent(i);
        CharSequence mentah = hasil == null ? null : hasil.getCharSequence(AvaraCatatCepat.KUNCI_TEKS);
        String teks = mentah == null ? "" : mentah.toString().replaceAll("\\s+", " ").trim();
        if (teks.length() > BATAS_TEKS) teks = teks.substring(0, BATAS_TEKS);
        String status = null;
        if (!teks.isEmpty()) {
            if (AvaraNotifPendengar.tambahBalasan(c, teks)) {
                String echo = teks.length() > BATAS_ECHO ? teks.substring(0, BATAS_ECHO) + "\u2026" : teks;
                status = "\u2713 " + echo + " \u00b7 " + AvaraNotifPendengar.jumlahBalasan(c) + " menunggu dicek di Avara";
            } else {
                status = "Gagal menyimpan, coba lagi";
            }
        }
        /* Menampilkan ulang juga menutup keadaan "mengirim" di kolom balas. */
        AvaraCatatCepat.tampil(c, status);
    }
}
