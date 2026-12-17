package id.avara.uji;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class MainActivity extends Activity {
    private TextView hasil;

    private Button tombol(LinearLayout kolom, String teks, Runnable aksi) {
        Button b = new Button(this);
        b.setText(teks);
        b.setOnClickListener(v -> { aksi.run(); tampil(); });
        kolom.addView(b);
        return b;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout kolom = new LinearLayout(this);
        kolom.setOrientation(LinearLayout.VERTICAL);
        kolom.setPadding(40, 160, 40, 40);
        if (notif()) {
            tombol(kolom, "Buka izin akses notifikasi",
                    () -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
            tombol(kolom, "Sambungkan ulang dan baca notifikasi yang ada", () -> {
                Pendengar p = Pendengar.aktif;
                if (p != null) { p.ambilYangAda(); return; }
                if (Build.VERSION.SDK_INT >= 24) {
                    try { NotificationListenerService.requestRebind(new ComponentName(this, Pendengar.class)); }
                    catch (Exception ignore) { }
                }
            });
            tombol(kolom, "Pengaturan aplikasi (baterai dan mulai otomatis)", () -> startActivity(
                    new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
        }
        hasil = new TextView(this);
        hasil.setTextIsSelectable(true);
        kolom.addView(hasil);
        ScrollView gulir = new ScrollView(this);
        gulir.addView(kolom);
        setContentView(gulir);
    }

    private boolean notif() {
        return getPackageName().endsWith(".notif");
    }

    @Override
    protected void onResume() {
        super.onResume();
        tampil();
    }

    private void tampil() {
        if (!notif()) { hasil.setText("APK kontrol terpasang."); return; }
        SharedPreferences p = getSharedPreferences("uji", MODE_PRIVATE);
        String log = p.getString("log", "");
        StringBuilder s = new StringBuilder();
        s.append("Pendengar: ").append(Pendengar.aktif != null ? "TERSAMBUNG" : "BELUM tersambung").append('\n');
        s.append("Terakhir tersambung: ").append(p.getString("tersambung", "-")).append('\n');
        s.append("Terakhir terputus: ").append(p.getString("putus", "-")).append('\n');
        s.append("Notifikasi terakhir yang terlihat: ").append(p.getString("terakhir", "-")).append('\n');
        String galat = p.getString("galat", "");
        if (!galat.isEmpty()) s.append("Galat: ").append(galat).append('\n');
        s.append("Aplikasi yang notifikasinya terlihat:\n").append(p.getString("paket", "").isEmpty() ? "-\n" : p.getString("paket", ""));
        s.append("\n");
        s.append(log.isEmpty() ? "Belum ada notifikasi keuangan tertangkap. Kembali ke sini setelah ada transaksi." : log);
        hasil.setText(s.toString());
    }
}
