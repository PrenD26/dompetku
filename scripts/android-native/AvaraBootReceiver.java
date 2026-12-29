package id.avara.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/* Memunculkan lagi notifikasi "Catat cepat" (bila dinyalakan di Pengaturan) setelah HP restart atau aplikasi diperbarui. */
public class AvaraBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (i == null) return;
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            AvaraCatatCepat.tampil(c, null);
            AvaraUpdate.pastikan(c);
        }
    }
}
