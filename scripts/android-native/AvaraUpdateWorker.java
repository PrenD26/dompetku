package id.avara.app;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/* Pekerja latar belakang pemeriksa rilis APK. Best-effort: Android menentukan waktu
   jalannya; versi baru diberitahukan sekali, versi lebih baru lagi diberitahukan lagi. */
public class AvaraUpdateWorker extends Worker {
    public AvaraUpdateWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        try {
            if (!AvaraUpdate.aktif(c)) return Result.success();
            if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return Result.success();
            String versi = AvaraUpdate.versiTerbaru(AvaraUpdate.ambilFeed());
            if (versi == null) return Result.success();
            if (AvaraUpdate.banding(versi, AvaraUpdate.versiTerpasang(c)) <= 0) return Result.success();
            if (versi.equals(AvaraUpdate.terakhir(c))) return Result.success();
            if (AvaraUpdate.tampil(c, versi)) AvaraUpdate.simpanTerakhir(c, versi);
        } catch (Exception ignore) { }
        return Result.success();
    }
}
